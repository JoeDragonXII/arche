export const iconNames=['none','plus','arrow','download','trash','heart','search','filter','share','menu','bell','settings','undo','redo','bold','italic','underline','home','user','grid','check','x','play','sparkles','left','right'] as const
export const iconLabels=['无','新增','前往','下载','删除','喜欢','搜索','筛选','分享','菜单','通知','设置','撤销','重做','粗体','斜体','下划线','首页','用户','网格','确认','关闭','播放','星光','上一页','下一页']
export const kinds=['frame','text','button','input','media','list','StatusOrb','QuantumProgress','MapCard','PhotoMap','PhotoStack','PhotoCompare','MetricCard','ActivityHeatmap','FloatingDock','SegmentedControl','UsageCapsule','ShortcutBar','StatusBadge','SeatPicker'] as const
export const effectNames=[
 'ParticleGlow','AuroraBackground','BeamCard',
 'HoverLift','PressBounce','ShimmerSweep',
 'BorderBeam','GlowPulse',
 'MeshGradient','DotPulse',
 'FadeRise','ScaleReveal','SkeletonWave'
] as const
export const states=['thinking','working','compacting','waiting','completed','error','standby','disconnected','unavailable'] as const
export const badgeStates=['live','loading','stale','error','neutral'] as const
export const palettes=['polar','iris','dusk','sage'] as const
export const themes=['default','lumina','dashboard','nebula'] as const
export const builtinIds=['shanghai-dusk','guangzhou-arcade','hangzhou-canal','nanchang-river','pearl-river-ferry','train-window'] as const

// The fallback belongs to the variant, not to the user's saved icon choice.
export function buttonIcon(n:{icon?:typeof iconNames[number];variant?:string}){
 return n.icon&&n.icon!=='none'?n.icon:n.variant==='icon'?'sparkles':undefined
}
