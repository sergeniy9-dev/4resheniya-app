import {useEffect,useState} from 'react';

export function useSceneMedia(query) {
  const [matches,setMatches]=useState(()=>typeof window!=='undefined'&&window.matchMedia(query).matches);
  useEffect(()=>{
    const media=window.matchMedia(query),update=()=>setMatches(media.matches);
    update();media.addEventListener('change',update);
    return()=>media.removeEventListener('change',update);
  },[query]);
  return matches;
}

// Input capability and layout width are independent.
export function useSceneTouch(){return useSceneMedia('(pointer: coarse)');}
