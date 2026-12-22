import {createRoot} from 'react-dom/client'
import '@long/ui/styles.css'
import {Viewer} from './viewer'
import type {DesignDocument} from './document'
import type {Board} from './schema'
const doc=JSON.parse(document.getElementById('design-data')!.textContent!) as Board|DesignDocument
document.title=(doc.title||'交互样稿')+' · 太初 · Archē'
createRoot(document.getElementById('viewer')!).render(<Viewer doc={doc}/>)
