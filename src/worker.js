import {populate,useCatalog} from './generate.js'
self.onmessage=({data})=>{useCatalog(data.catalog);self.postMessage(populate(data.seed,data.blocks))}
