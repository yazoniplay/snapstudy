import React from "react";
import { StyleSheet, Text as NativeText, TextInput as NativeTextInput } from "react-native";
import type { TextProps, TextInputProps } from "react-native";
import { translateUiText, useLanguage } from "../lib/language";
import { useTheme } from "../lib/theme";

function localize(value:string,language:Parameters<typeof translateUiText>[1]){
 return translateUiText(value,language);
}
function translateChildren(children:React.ReactNode,language:Parameters<typeof translateUiText>[1]):React.ReactNode{
 if(typeof children==="string")return localize(children,language);
 if(typeof children==="number"||children===null||children===undefined||typeof children==="boolean")return children;
 if(Array.isArray(children))return children.map((child,index)=><React.Fragment key={index}>{translateChildren(child,language)}</React.Fragment>);
 if(React.isValidElement(children)){
  if(children.type===NativeText)return React.cloneElement(children as React.ReactElement<any>,{},translateChildren((children.props as any).children,language));
  return children;
 }
 return children;
}
function fontScaleMultiplier(scale: "small" | "normal" | "large" | "extra-large") {
 return scale === "small" ? 0.92 : scale === "large" ? 1.12 : scale === "extra-large" ? 1.35 : 1;
}
function scaledTextStyle(style:TextProps["style"]|TextInputProps["style"], multiplier:number, rtl:boolean) {
 const flatStyle=StyleSheet.flatten(style);
 const fontSize=flatStyle?.fontSize;
 const lineHeight=flatStyle?.lineHeight;
 const sizeOverride: {fontSize?:number;lineHeight?:number} = {};
 if(typeof fontSize==="number")sizeOverride.fontSize=fontSize*multiplier;
 if(typeof lineHeight==="number")sizeOverride.lineHeight=lineHeight*multiplier;
 return [style,rtl?{writingDirection:"rtl" as const}:null,Object.keys(sizeOverride).length?sizeOverride:null];
}
export function LocalizedText(props:TextProps){
 const {language}=useLanguage();
 const {fontScale}=useTheme();
 return <NativeText {...props} allowFontScaling={props.allowFontScaling ?? true} style={scaledTextStyle(props.style,fontScaleMultiplier(fontScale),language==="ar")}>{translateChildren(props.children,language)}</NativeText>;
}
export function LocalizedTextInput(props:TextInputProps){
 const {language}=useLanguage();
 const placeholder=props.placeholder?localize(props.placeholder,language):props.placeholder;
 const accessibilityLabel=props.accessibilityLabel?localize(props.accessibilityLabel,language):props.accessibilityLabel;
 const {fontScale}=useTheme();
 return <NativeTextInput {...props} style={scaledTextStyle(props.style,fontScaleMultiplier(fontScale),language==="ar")} textAlign={props.textAlign || (language === "ar" ? "right" : undefined)} placeholder={placeholder} accessibilityLabel={accessibilityLabel} allowFontScaling={props.allowFontScaling ?? true}/>;
}
