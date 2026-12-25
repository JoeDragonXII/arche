use serde::{Deserialize, Serialize};
use std::{
    fs::{self, File},
    io::{Read, Write},
    path::{Component, Path, PathBuf},
    time::UNIX_EPOCH,
};

pub type Result<T> = std::result::Result<T, String>;
pub const LIMIT: u64 = 25 * 1024 * 1024;
pub const RECOVERY: &str = "recovery.arche";

pub fn check_path(path: &Path) -> Result<()> {
    // No device paths, UNC shares, alternate streams or arbitrary extensions.
    #[cfg(windows)]
    if !matches!(path.components().next(),Some(Component::Prefix(p)) if matches!(p.kind(),std::path::Prefix::Disk(_)))
        || path.to_string_lossy().chars().skip(2).any(|c| c == ':')
    {
        return Err("请使用本地磁盘上的项目文件".into());
    }
    if !path.is_absolute()
        || !path
            .extension()
            .is_some_and(|ext| ext.eq_ignore_ascii_case("arche"))
    {
        return Err("请选择 .arche 项目文件".into());
    }
    if let Ok(meta) = fs::symlink_metadata(path) {
        if !meta.is_file() || meta.is_symlink() {
            return Err("项目必须是普通文件".into());
        }
    }
    Ok(())
}

pub fn read(path: &Path) -> Result<String> {
    let file = File::open(path).map_err(|e| format!("打开失败：{e}"))?;
    let mut data = String::new();
    file.take(LIMIT + 1)
        .read_to_string(&mut data)
        .map_err(|e| format!("读取失败：{e}"))?;
    if data.len() as u64 > LIMIT {
        return Err("项目超过 25 MB 上限".into());
    }
    Ok(data)
}

// Same-volume persist replaces the destination only after the complete write.
pub fn replace(path: &Path, data: &str) -> Result<()> {
    if data.len() as u64 > LIMIT {
        return Err("项目超过 25 MB 上限".into());
    }
    let write = || -> std::io::Result<()> {
        let mut tmp = tempfile::NamedTempFile::new_in(path.parent().unwrap())?;
        tmp.write_all(data.as_bytes())?;
        tmp.as_file().sync_all()?;
        tmp.persist(path)?;
        Ok(())
    };
    write().map_err(|e| format!("保存失败：{e}"))
}

#[derive(Serialize, Clone)]
pub struct Project {
    pub path: PathBuf,
    pub data: String,
}

impl Project {
    pub fn open(path: PathBuf) -> Result<Self> {
        check_path(&path)?;
        Ok(Self {
            data: read(&path)?,
            path,
        })
    }
    pub fn check_unchanged(&self) -> Result<()> {
        check_path(&self.path)?;
        if read(&self.path).ok().as_ref() != Some(&self.data) {
            return Err("文件已被其他程序修改、移动或删除，请另存为".into());
        }
        Ok(())
    }
}

#[derive(Serialize, Deserialize, Clone, Default)]
pub struct Recent {
    pub path: PathBuf,
    pub title: String,
    #[serde(default, skip_deserializing)]
    pub updated: u64,
    #[serde(default, skip_deserializing)]
    pub missing: bool,
}

#[derive(Default)]
pub struct Store {
    pub root: PathBuf,
    pub current: Option<Project>,
    pub candidate: Option<Project>,
    pub recent: Vec<Recent>,
}

impl Store {
    pub fn init(&mut self, root: PathBuf) -> Result<()> {
        fs::create_dir_all(&root).map_err(|e| e.to_string())?;
        self.root = root;
        let file = self.root.join("recent.json");
        if file.exists() {
            // A corrupt recent list must not prevent crash recovery on launch.
            self.recent = read(&file)
                .ok()
                .and_then(|data| serde_json::from_str(&data).ok())
                .unwrap_or_default();
            self.recent.retain(|entry| check_path(&entry.path).is_ok());
            self.recent.truncate(10);
        }
        Ok(())
    }
    pub fn list(&self) -> Vec<Recent> {
        let mut entries = self.recent.clone();
        for item in &mut entries {
            let meta = fs::metadata(&item.path);
            item.missing = meta.is_err();
            item.updated = meta
                .and_then(|m| m.modified())
                .ok()
                .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                .map_or(0, |t| t.as_millis() as u64);
        }
        entries
    }
    pub fn remember(&mut self, path: PathBuf, title: Option<String>) -> Result<Vec<Recent>> {
        let mut entries = self.recent.clone();
        entries.retain(|e| e.path != path);
        if let Some(title) = title {
            entries.insert(
                0,
                Recent {
                    path,
                    title,
                    ..Default::default()
                },
            );
            entries.truncate(10);
        }
        replace(
            &self.root.join("recent.json"),
            &serde_json::to_string(&entries).map_err(|e| e.to_string())?,
        )?;
        self.recent = entries;
        Ok(self.list())
    }
    pub fn save(&mut self, path: PathBuf, data: String, overwrite: bool) -> Result<PathBuf> {
        check_path(&path)?;
        if overwrite {
            self.current
                .as_ref()
                .filter(|p| p.path == path)
                .ok_or("请先另存为")?
                .check_unchanged()?;
        }
        replace(&path, &data)?;
        self.current = Some(Project {
            path: path.clone(),
            data,
        });
        Ok(path)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn unicode_roundtrip_and_conflict() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("设计 空格.ARCHE");
        let mut s = Store::default();
        s.save(file.clone(), "初稿".into(), false).unwrap();
        s.save(file.clone(), "二稿".into(), true).unwrap();
        assert_eq!(Project::open(file.clone()).unwrap().data, "二稿");
        fs::write(&file, "外部修改").unwrap();
        assert!(s.save(file.clone(), "冲突".into(), true).is_err());
        assert_eq!(read(&file).unwrap(), "外部修改");
        assert_eq!(s.current.unwrap().data, "二稿");
        assert_eq!(fs::read_dir(dir.path()).unwrap().count(), 1);
    }
    #[test]
    fn fail_closed() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("x.arche");
        replace(&file, "old").unwrap();
        assert!(replace(&file, &"x".repeat(LIMIT as usize + 1)).is_err());
        assert_eq!(read(&file).unwrap(), "old");
        assert!(replace(dir.path(), "bad").is_err());
        assert!(check_path(&dir.path().join("x.txt")).is_err());
        assert!(check_path(Path::new("relative.arche")).is_err());
        assert!(Store::default()
            .save(file.clone(), "bad".into(), true)
            .is_err());
        #[cfg(windows)]
        {
            use std::os::windows::fs::OpenOptionsExt;
            let _lock = fs::OpenOptions::new()
                .read(true)
                .share_mode(1)
                .open(&file)
                .unwrap();
            assert!(replace(&file, "bad").is_err());
            assert_eq!(read(&file).unwrap(), "old");
            assert_eq!(fs::read_dir(dir.path()).unwrap().count(), 1);
        }
    }
    #[test]
    fn restart_recovery_and_recent() {
        let dir = tempfile::tempdir().unwrap();
        let mut s = Store::default();
        s.init(dir.path().into()).unwrap();
        let path = dir.path().join("1.arche");
        for i in 0..12 {
            s.remember(dir.path().join(format!("{i}.arche")), Some(i.to_string()))
                .unwrap();
        }
        s.remember(path.clone(), Some("最新".into())).unwrap();
        replace(&dir.path().join(RECOVERY), "草稿").unwrap();
        let mut next = Store::default();
        next.init(dir.path().into()).unwrap();
        assert_eq!(next.list().len(), 10);
        assert!(next.list()[0].missing);
        assert_eq!(next.list()[0].title, "最新");
        assert_eq!(read(&next.root.join(RECOVERY)).unwrap(), "草稿");
        assert_eq!(next.remember(path, None).unwrap().len(), 9);
        fs::write(dir.path().join("recent.json"), "{").unwrap();
        next.init(dir.path().into()).unwrap();
        assert!(next.list().is_empty());
        assert_eq!(read(&next.root.join(RECOVERY)).unwrap(), "草稿");
    }
}
