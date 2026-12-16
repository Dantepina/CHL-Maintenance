const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('outputs/Fleet Maintenance.html','utf8');
const seed = html.match(/<script id="seed" type="application\/json">(.*?)<\/script>/s)[1];
const js = html.match(/<script>(.*?)<\/script>/s)[1];
const storage = new Map();
function start(){
  const elements = new Map();
  const listeners = new Map();
  function node(selector){
    if(!elements.has(selector)) elements.set(selector,{
      textContent:selector==='#seed'?seed:'',innerHTML:'',open:false,
      showModal(){this.open=true;},close(){this.open=false;},
      addEventListener(type,fn){listeners.set(selector+' '+type,fn);}
    });
    return elements.get(selector);
  }
  const sandbox = vm.createContext({
    document:{querySelector:node,addEventListener(){}},window:{addEventListener(){}},
    localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},
    setInterval(){},structuredClone,crypto:require('node:crypto').webcrypto,
    FormData:class {entries(){return Object.entries(sandbox.formValues)[Symbol.iterator]();} [Symbol.iterator](){return this.entries();}}
  });
  const run=code=>vm.runInContext(code,sandbox);
  const submit=values=>{sandbox.formValues=values;listeners.get('#editor-form submit')({preventDefault(){}});};
  run(js);
  return {run,submit,node};
}
let app=start();
assert.match(app.node('#view').innerHTML,/Maintenance dashboard/);
assert.equal(app.run('modelList().length'),6);
assert.equal(app.run('data.vessels.length'),4);
assert.equal(app.run('data.history.length'),149);
assert.equal(app.run('status(data.tasks[0]).rank'),4);
assert.equal(app.run('data.tasks[0].dueHours'),942);
app.run('readingEditor("a0")');
app.submit({asset:'a0',hours:'930',date:app.run('today()')});
assert.equal(app.run('status(data.tasks[0]).rank'),2);
assert.match(app.node('#view').innerHTML,/Due soon/);
app.run('readingEditor("a0")');
app.submit({asset:'a0',hours:'929',date:app.run('today()')});
assert.match(app.node('.form-error').textContent,/at or above/);
assert.equal(app.run('asset("a0").reading'),930);
app.run('dialog.close();taskEditor("0")');
app.submit({name:'Test service',vessel:'0',asset:'a0',dueDate:app.run('today()'),dueHours:'950',days:'30',hours:'100',leadDays:'14',leadHours:'25'});
assert.equal(app.run('status(data.tasks.at(-1)).rank'),1);
app.run('logEditor(data.tasks.at(-1).id)');
app.submit({task:app.run('data.tasks.at(-1).id'),date:app.run('today()'),reading:'940',action:'I',notes:'Test note'});
assert.equal(app.run('data.tasks.at(-1).dueHours'),1040);
assert.equal(app.run('data.tasks.at(-1).dueDate === addDays(today(),30)'),true);
assert.equal(app.run('data.history.at(-1).notes'),'Test note');
app=start();
assert.equal(app.run('asset("a0").reading'),940);
assert.equal(app.run('data.history.length'),150);
for(const page of ['Vessels','Schedule','History','Engine models']){
  app.run('navigate('+JSON.stringify(page)+')');
  assert.match(app.node('#view').innerHTML,/<h1>/);
}
app.run('detail="0";navigate("Vessels")');
assert.match(app.node('#view').innerHTML,/RE521538/);
console.log('Passed local storage reload, source data, all views, meter validation, reminders, and recurring service.');
