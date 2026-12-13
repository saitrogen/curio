import {readFileSync,existsSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
const lessons=runInNewContext(readFileSync('app/catalog.js','utf8').replace('export default ', '')+';lessons')
const ids=new Set()
for(const lesson of lessons){
 const {id,choices,img,min}=lesson
 assert(!ids.has(id),id)
 ids.add(id)
 assert(id==='nasa'||/^[a-zA-Z0-9_-]{11}$/.test(id),id)
 assert(Object.values(lesson).every(Boolean),id)
 assert(min>0&&choices.length===3&&new Set(choices).size===3,id)
 assert(['jpg','svg'].some(ext=>existsSync('public/img/'+img+'.'+ext)),img)
}
assert(existsSync('public/black-hole.webm')&&existsSync('public/disk.vtt'))
console.log(ids.size,'unique lessons validated')
const originals=runInNewContext(readFileSync('app/shorts.js','utf8').replace('export default ', '')+';shorts')
for(const clip of originals){
 assert(clip.local&&clip.min<=3&&clip.choices.length===3&&!ids.has(clip.id))
 for(const ext of ['webm','jpg'])assert(existsSync('public/clips/'+clip.id+'.'+ext))
 ids.add(clip.id)
}
const imports=JSON.parse(readFileSync('app/imports.json','utf8'))
for(const video of imports){
 assert(/^[a-zA-Z0-9_-]{11}$/.test(video.id)&&!ids.has(video.id))
 assert(video.title&&video.channel&&video.topic)
 ids.add(video.id)
}
console.log(ids.size,'total including originals and imports')
