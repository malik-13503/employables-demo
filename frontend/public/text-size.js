// Apply the saved text size before the page draws, so it never jumps
try { var t = localStorage.getItem("ir_text_size"); if (t) document.documentElement.setAttribute("data-text", t); } catch (e) {}
