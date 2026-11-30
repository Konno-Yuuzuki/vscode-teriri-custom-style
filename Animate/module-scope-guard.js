// module-scope-guard
// 给同批 js-module 里的 CommonJS 脚本一个「模块局部」的 module/exports。
// ESM 顶层 var 不会落到全局，所以 VS Code 自己的 UMD（xterm / vscode-oniguruma /
// vscode-textmate / katex …）不会被污染，终端和语法高亮都正常。
// 必须排在 updateHandler 之前：var 提升后值是 undefined，赋值太晚就变成
// TypeError: Cannot set properties of undefined (setting 'exports')。
var module = { exports: {} };
var exports = module.exports;
