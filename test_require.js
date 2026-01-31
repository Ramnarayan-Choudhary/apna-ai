
import { createRequire } from "module";
const require = createRequire(import.meta.url);
console.log("Start require test");
try {
    const express = require('express');
    console.log("Express required successfully");
} catch (e) {
    console.error(e);
}
console.log("End require test");
