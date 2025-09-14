import fetch from "node-fetch";

const res = await fetch("https://libretranslate.com/languages");

console.log(await res.json());