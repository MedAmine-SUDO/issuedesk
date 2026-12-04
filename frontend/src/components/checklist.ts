export type Mark = ' ' | 'x' | '!';
const LINE = /^\[( |x|!)\] (.*?)(?: — (.*))?$/;
export function parseLine(line: string) {
    const m = LINE.exec(line);
    return m ? { mark: m[1] as Mark, text: m[2], note: m[3] ?? '' } : null;
}
export function formatLine(mark: Mark, text: string, note: string) {
    const n = note.replace(/\n/g, ' ').trimStart(); // keep trailing spaces so typing works
    return `[${mark}] ${text}${n.trim() ? ' — ' + n : ''}`;
}
