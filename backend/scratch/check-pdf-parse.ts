import pdf from 'pdf-parse';
console.log('pdf-parse default export type:', typeof pdf);
console.log('pdf-parse keys:', Object.keys(pdf || {}));
