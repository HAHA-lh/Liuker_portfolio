import type { Metadata } from "next";
import "../globals.css";
import ImmersionLab from "./sample";
export const metadata: Metadata = {title:"LIUKER / IMMERSION LAB",robots:{index:false,follow:false}};
export default function Page(){return <ImmersionLab/>;}
