import {useEffect,useRef} from 'react';

// Keep native in-progress numeric text ("0.", "-", empty). Converting every
// keystroke to Number and feeding it back into value turns "0.6" into "6".
export default function ShowerNumberInput({value,onValue,...props}) {
 const ref=useRef(null);
 useEffect(()=>{if(ref.current && document.activeElement!==ref.current)ref.current.value=value??'';},[value]);
 return <input {...props} ref={ref} type="number" defaultValue={value??''} onChange={e=>onValue(e.target.value)}/>;
}
