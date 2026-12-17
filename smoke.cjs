// Lightweight logic checks with stand-ins for the DOM. Run with node smoke.cjs.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = fs.readFileSync(__dirname + '/demo.html','utf8');
const source = html.split('<script>')[1].split('</script>')[0];
let saved;
const element = () => ({
  setAttribute(){}, append(){}, click(){}, querySelector(){return element()},lastChild:{}
});
const controls = {};
const context = vm.createContext({
  document: {
    querySelector:s=>controls[s]??=element(),
    querySelectorAll:s=>s==='.lane'?Array.from({length:7},element):[],
    createElement:element
  },
  Blob, URL:{createObjectURL:b=>{saved=b;return 'fixture'},revokeObjectURL(){}},
  clearInterval, setTimeout:()=>{}
});
vm.runInContext(source,context);
(async()=>{
  for (let k=0;k<3;k++){
    vm.runInContext('select('+k+')',context);
    controls['#jump'].onclick();
    controls['#save'].onclick();
    const data=JSON.parse(await saved.text());
    assert.equal(data.synthetic,true);
    assert.equal(data.rows.length,121);
    assert.equal(data.onset_ms,[1000,2600,1300][k]);
    assert.equal(controls.input.value*100,data.onset_ms);
    assert(data.rows.every(row=>row.length===7&&row.every(n=>n===null||Number.isFinite(n))));
    if(k===1)assert.match(controls.aside.innerHTML,/\+1650 ms/);
    if(k===2){
      assert.match(controls.aside.innerHTML,/70%/);
      assert.deepEqual(data.rows[50].slice(0,4),[null,null,null,null]);
      assert(Number.isFinite(data.rows[50][5]));
      assert.equal(data.rows[50][6],null);
    }
    if(process.argv.includes('--fixtures')){
      fs.mkdirSync(__dirname+'/fixtures',{recursive:true});
      fs.writeFileSync(__dirname+'/fixtures/trial-'+(k+1)+'.json',JSON.stringify(data));
    }
  }
  console.log('Passed all three simulated trials');
})().catch(e=>{console.error(e);process.exitCode=1});
