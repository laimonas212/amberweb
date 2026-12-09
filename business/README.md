# Amber Business

Atskira Amber Business aplikacija, skirta diegti į atskirą Netlify site su custom domain `business.amberweb.lt`.

## Netlify build settings
- Base directory: `business`
- Build command: `npm run build`
- Publish directory: `dist`
- Node: 22

Šiame etape įgyvendintas atskiras responsive UI karkasas ir demonstracinė apžvalga. Rodomi skaičiai bei sąskaitos yra tik demonstraciniai duomenys; jie nėra saugomi duomenų bazėje. Prieš naudojant realiai būtina prijungti autentifikaciją, Netlify Functions API ir jau sukurtą PostgreSQL schemą.

## Local development
`cd business && npm install && npm run dev`
