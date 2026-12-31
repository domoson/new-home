import { ChevronDown, Compass } from 'lucide-react'

const exteriorViews=[
  {id:'se',label:'Südost',option:'Südost · Garten',title:'Südost-Perspektive (Garten & Terrasse)'},
  {id:'ne',label:'Nordost',option:'Nordost · Eingang',title:'Nordost-Perspektive (Eingang & Wärmepumpe)'},
  {id:'east',label:'Ostansicht',option:'Ost · Giebel',title:'Ostansicht (Giebel)'},
  {id:'site',label:'Gesamt',option:'Gesamt · Grundstück',title:'Grundstück & Nachbarschaft'},
] as const
type ExteriorView=typeof exteriorViews[number]['id']
interface ViewOption<T extends string>{id:T;label:string;option:string;title?:string}

function PresetPicker<T extends string>({views,onView,label,placeholder,living=false}:{views:readonly ViewOption<T>[];onView:(view:T)=>void;label:string;placeholder:string;living?:boolean}){
  return <>
    <div className="e3-view-presets" style={living?{left:12}:undefined} role="group" aria-label={living?'Blick im Erdgeschoss':'E3 Perspektiven'}>
      {views.map(view=><button key={view.id} onClick={()=>onView(view.id)} title={view.title}>{view.label}</button>)}
    </div>
    <label className={`mobile-view-presets${living?' mobile-living-presets':''}`}>
      <Compass size={17} aria-hidden="true"/>
      <select aria-label={label} title={label} defaultValue="" onChange={event=>{
        const choice=views.find(view=>view.id===event.currentTarget.value)
        if(choice)onView(choice.id)
        // This is a camera action, not a persistent selected state. Allow the
        // same camera preset to be chosen again after rotating manually.
        event.currentTarget.value=''
      }}>
        <option value="" disabled>{placeholder}</option>
        {views.map(view=><option key={view.id} value={view.id}>{view.option}</option>)}
      </select>
      <ChevronDown size={14} aria-hidden="true"/>
    </label>
  </>
}

export function ExteriorViewPresets({onView}:{onView:(view:ExteriorView)=>void}){
  return <PresetPicker views={exteriorViews} onView={onView} label="Außenperspektive auswählen" placeholder="Perspektive"/>
}
export function LivingViewPresets<T extends string>({views,onView}:{views:readonly T[];onView:(view:T)=>void}){
  return <PresetPicker views={views.map(id=>({id,label:id,option:id}))} onView={onView} label="Blick im Erdgeschoss auswählen" placeholder="Blick wählen" living/>
}
