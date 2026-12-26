export const CLAVE_TEMA = "san-benito-tema";

/** Se pega en el <head>: lee la elección guardada y la pone en <html> antes del primer cuadro. */
export const SCRIPT_TEMA = `try{var t=localStorage.getItem("${CLAVE_TEMA}");if(t==="oscuro"||t==="claro")document.documentElement.dataset.tema=t}catch(e){}`;
