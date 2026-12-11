export const languages = [['en','English'],['de','Deutsch'],['ja','日本語'],['bg','Български']];
export const categories = ['dessert','struggle','main','salad','vegan','breakfast','snack','soup','side','drink','other'];
export const ingredientLine = i => typeof i==='string'?i:[i.amount,i.unit,i.name].filter(Boolean).join(' ');
export const coverIndex = r => [...(r.parent || r.id || r.title)].reduce((n,c)=>n+c.codePointAt(0),0)%3;
