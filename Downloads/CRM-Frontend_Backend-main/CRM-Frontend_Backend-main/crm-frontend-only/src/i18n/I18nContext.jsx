import { createContext, useContext, useLayoutEffect, useMemo, useState } from 'react';
import { translate } from './catalog';
export const PREFERENCE_KEY='crm.uiPreferences';
export const LANGUAGES=[{value:'en',label:'English'},{value:'hi',label:'हिन्दी'},{value:'mr',label:'मराठी'}];
export function readPreferences(){
  try{const stored=JSON.parse(localStorage.getItem(PREFERENCE_KEY)||'{}');return {language:LANGUAGES.some(l=>l.value===stored.language)?stored.language:'en',theme:stored.theme==='dark'?'dark':'light'};}
  catch{return {language:'en',theme:'light'};}
}
const I18nContext=createContext({language:'en',theme:'light',t:value=>value});
export function I18nProvider({children}){
  const [preferences,setPreferences]=useState(readPreferences);
  useLayoutEffect(()=>{
    document.documentElement.lang=preferences.language;
    document.documentElement.dataset.theme=preferences.theme;
    document.documentElement.style.colorScheme=preferences.theme;
    try{localStorage.setItem(PREFERENCE_KEY,JSON.stringify(preferences));}catch{/* Preferences still work if storage is disabled. */}
  },[preferences]);
  const value=useMemo(()=>({...preferences,t:(key,parameters)=>translate(preferences.language,key,parameters),setLanguage:language=>{if(LANGUAGES.some(l=>l.value===language))setPreferences(current=>({...current,language}));},toggleTheme:()=>setPreferences(current=>({...current,theme:current.theme==='dark'?'light':'dark'}))}),[preferences]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
export const useI18n=()=>useContext(I18nContext);
