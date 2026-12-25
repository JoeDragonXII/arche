#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod storage;
use rfd::{AsyncFileDialog, AsyncMessageDialog, MessageButtons, MessageDialogResult};
use std::{collections::VecDeque, fs, path::PathBuf, sync::Mutex};
use storage::{Project, Recent, Result, Store, RECOVERY};
use tauri::{Emitter, Manager, State, WebviewWindow};

type Files<'a> = State<'a, Mutex<Store>>;
type Launches = Mutex<VecDeque<PathBuf>>;

#[tauri::command]
fn recent(files: Files<'_>, remove: Option<PathBuf>, title: Option<String>) -> Result<Vec<Recent>> {
    let mut s = files.lock().unwrap();
    if let Some(path) = remove {
        return s.remember(path, None);
    }
    if let Some(title) = title {
        let path = s.current.as_ref().ok_or("尚未打开文件")?.path.clone();
        return s.remember(path, Some(title));
    }
    Ok(s.list())
}

fn dialog(window: &WebviewWindow, files: &Files<'_>) -> AsyncFileDialog {
    let dialog = AsyncFileDialog::new()
        .set_parent(window)
        .add_filter("Archē 项目", &["arche"]);
    let store = files.lock().unwrap();
    match store
        .current
        .as_ref()
        .and_then(|project| project.path.parent())
    {
        Some(dir) if dir.is_dir() => dialog.set_directory(dir),
        _ => dialog,
    }
}

// No renderer-supplied path is used unless previously selected in native UI.
#[tauri::command]
async fn open_project(
    window: WebviewWindow,
    files: Files<'_>,
    queue: State<'_, Launches>,
    recent_path: Option<PathBuf>,
    launch: bool,
) -> Result<Option<Project>> {
    let path = if launch {
        let mut launches = queue.lock().unwrap();
        let next = launches.pop_front();
        if !launches.is_empty() {
            // A failed open must not strand later launches coalesced by the UI.
            let _ = window.emit("arche-open", ());
        }
        next
    } else if let Some(path) = recent_path {
        if !files
            .lock()
            .unwrap()
            .recent
            .iter()
            .any(|entry| entry.path == path)
        {
            return Err("不在最近项目中".into());
        }
        Some(path)
    } else {
        dialog(&window, &files)
            .set_title("打开 Archē 项目")
            .pick_file()
            .await
            .map(|f| f.path().to_owned())
    };
    let Some(path) = path else { return Ok(None) };
    let mut store = files.lock().unwrap();
    store.candidate = None;
    let file = Project::open(path, &store)?;
    store.candidate = Some(file.clone());
    Ok(Some(file))
}

// Commit only after schema, assets and the dirty prompt have all succeeded.
#[tauri::command]
fn accept_project(files: Files<'_>) -> Result<()> {
    let mut s = files.lock().unwrap();
    let candidate = s.candidate.take().ok_or("项目已失效，请重新打开")?;
    candidate.check_unchanged()?;
    s.current = Some(candidate);
    Ok(())
}

#[tauri::command]
async fn save_project(
    window: WebviewWindow,
    files: Files<'_>,
    data: String,
    path: Option<PathBuf>,
    title: String,
) -> Result<Option<PathBuf>> {
    let overwrite = path.is_some();
    let path = match path {
        Some(path) => path,
        None => {
            let name: String = title
                .chars()
                .take(80)
                .map(|c| {
                    if c.is_control() || r#"\/:*?"<>|"#.contains(c) {
                        '-'
                    } else {
                        c
                    }
                })
                .collect();
            let name = if name.trim().is_empty() {
                "未命名设计"
            } else {
                name.trim()
            };
            let Some(path) = dialog(&window, &files)
                .set_title("保存 Archē 项目")
                .set_file_name(format!("{name}.arche"))
                .save_file()
                .await
            else {
                return Ok(None);
            };
            path.path().to_owned()
        }
    };
    files.lock().unwrap().save(path, data, overwrite).map(Some)
}

#[tauri::command]
fn recovery(files: Files<'_>, action: String, data: Option<String>) -> Result<Option<String>> {
    let s = files.lock().unwrap();
    let path = s.root.join(RECOVERY);
    // Do not follow links or move a directory under the recovery filename.
    match fs::symlink_metadata(&path) {
        Ok(meta) if !meta.is_file() || meta.is_symlink() => {
            return Err("恢复路径不是普通文件，请检查本地恢复区".into())
        }
        Err(e) if e.kind() != std::io::ErrorKind::NotFound => {
            return Err(format!("无法检查恢复文件：{e}"))
        }
        Err(_) if action == "read" => return Ok(None),
        _ => (),
    }
    match action.as_str() {
        "read" => return storage::read(&path).map(Some),
        "write" => storage::replace(&path, &data.ok_or("缺少恢复数据")?)?,
        "clear" => match fs::remove_file(path) {
            Err(e) if e.kind() != std::io::ErrorKind::NotFound => {
                return Err(format!("清理恢复文件失败：{e}"))
            }
            _ => (),
        },
        // Keep unreadable snapshots available for manual rescue.
        "archive" => {
            let id = std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap_or_default()
                .as_nanos();
            fs::rename(&path, s.root.join(format!("recovery-{id}.arche")))
                .map_err(|e| e.to_string())?;
        }
        _ => return Err("未知的恢复命令".into()),
    }
    Ok(None)
}

#[tauri::command]
async fn confirm_changes(window: WebviewWindow) -> &'static str {
    match AsyncMessageDialog::new()
        .set_parent(&window)
        .set_title("太初 · Archē")
        .set_description("是否保存当前项目的修改？\n选择“否”将放弃本次未保存的修改。")
        .set_buttons(MessageButtons::YesNoCancel)
        .show()
        .await
    {
        MessageDialogResult::Yes => "save",
        MessageDialogResult::No => "discard",
        _ => "cancel",
    }
}

fn main() {
    let queue: Launches = Mutex::new(
        std::env::args_os()
            .nth(1)
            .map(PathBuf::from)
            .into_iter()
            .collect(),
    );
    tauri::Builder::default()
        .manage(queue)
        .plugin(tauri_plugin_single_instance::init(|app, args, _| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
            if let Some(path) = args.get(1) {
                app.state::<Launches>()
                    .lock()
                    .unwrap()
                    .push_back(path.into());
                let _ = app.emit("arche-open", ());
            }
        }))
        .setup(|app| {
            let mut files = Store::default();
            files.init(app.path().app_local_data_dir()?)?;
            app.manage(Mutex::new(files));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            recent,
            open_project,
            accept_project,
            save_project,
            recovery,
            confirm_changes
        ])
        .run(tauri::generate_context!())
        .expect("Archē startup failed");
}
