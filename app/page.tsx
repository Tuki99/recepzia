// La portada y el dashboard comparten la misma agenda. Reexportarla evita que
// dos copias de la lógica de permisos se separen con el tiempo.
export { default } from "./dashboard/page";
