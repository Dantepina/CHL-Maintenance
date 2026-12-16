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
assert.doesNotMatch(app.node('#view').innerHTML,/Log misc work/);
app.run('navigate("History");logEditor()');
assert.doesNotMatch(app.node('#view').innerHTML,/Log misc work/);
assert.match(app.node('#editor-form').innerHTML,/Log misc work/);
app.run('dialog.close()');
const originalTasks=app.run('data.tasks.length');
app.run('miscEditor("0")');
app.submit({name:'Replaced cabin latch',vessel:'0',asset:'',date:app.run('today()'),notes:'Checked operation'});
assert.equal(app.run('data.history.at(-1).name'),'Replaced cabin latch');
assert.equal(app.run('data.history.at(-1).hours'),null);
assert.equal(app.run('data.tasks.length'),originalTasks);
app.run('miscEditor("0")');
app.submit({name:'Tightened bracket',vessel:'0',asset:'a0',date:app.run('today()'),reading:'966',notes:''});
app=start();
app.run('navigate("History","0")');
assert.match(app.node('#view').innerHTML,/Replaced cabin latch/);
assert.match(app.node('#view').innerHTML,/Tightened bracket/);
assert.equal(app.run('data.history.at(-1).hours'),966);
console.log('Vessel-wide and equipment misc work save, reload, and display without schedule changes.');
