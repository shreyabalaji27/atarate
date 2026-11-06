// Fictional demo data (Northwind Facilities). Not real procurement data.
window.D = {
  reqs: [
    {id:'REQ-1042',title:'Warehouse LED retrofit (240 units)',dept:'Facilities',budget:48000,due:'2026-11-05',status:'Quoting'},
    {id:'REQ-1041',title:'HVAC filter supply, Q4',dept:'Facilities',budget:6200,due:'2026-10-28',status:'Open'},
    {id:'REQ-1040',title:'Forklift battery replacement',dept:'Operations',budget:18500,due:'2026-10-30',status:'Quoting'},
    {id:'REQ-1039',title:'Office chairs (60)',dept:'Admin',budget:21000,due:'2026-11-20',status:'Draft'},
    {id:'REQ-1038',title:'Fire extinguisher servicing',dept:'Facilities',budget:3400,due:'2026-10-20',status:'Open'},
    {id:'REQ-1037',title:'Safety signage pack',dept:'Operations',budget:2300,due:'2026-10-18',status:'Awarded'}
  ],
  quotes: [
    {supplier:'Brightline Electric',price:44200,lead:21,rating:4.6,terms:'Net 30'},
    {supplier:'Volt & Co',price:46900,lead:12,rating:4.3,terms:'Net 45'},
    {supplier:'Northgrid Supply',price:41800,lead:35,rating:4.1,terms:'Net 30'}
  ],
  appr: [
    {id:'AP-312',item:'Packaging film PO',amount:12400,by:'Priya N.',state:'Pending'},
    {id:'AP-311',item:'Contractor extension',amount:8900,by:'Marcus T.',state:'Pending'},
    {id:'AP-310',item:'Forklift service contract',amount:15200,by:'Priya N.',state:'Approved'}
  ],
  orders: [
    {id:'PO-2201',supplier:'Safeguard Ltd',item:'Safety signage pack',amount:2150,eta:'2026-10-18',status:'In transit'},
    {id:'PO-2200',supplier:'CleanAir Co',item:'HVAC filters',amount:5900,eta:'2026-10-09',status:'Delivered'},
    {id:'PO-2199',supplier:'PalletWorks',item:'Pallet racking',amount:9300,eta:'2026-10-24',status:'Processing'}
  ],
  inv: [
    {id:'INV-8841',supplier:'Safeguard Ltd',order:'PO-2201',amount:2150,due:'2026-10-25',status:'Due'},
    {id:'INV-8830',supplier:'CleanAir Co',order:'PO-2200',amount:5900,due:'2026-10-09',status:'Overdue'},
    {id:'INV-8822',supplier:'PalletWorks',order:'PO-2188',amount:7400,due:'2026-09-30',status:'Paid'}
  ],
  activity: ['Volt & Co submitted a quote on REQ-1042','Priya N. requested approval for $12,400','PO-2200 marked delivered','INV-8830 is overdue']
};
D.reqs.forEach((r,i)=>r.by=i<4?'You':'Priya N.');
Object.assign(D,{
 waiting:[
  {id:'w1',k:'Question',t:'Burst pipe under the staff canteen sink — water off at the stopcock',d:'1 question from a supplier, still unanswered. The answer is public, so nobody has to ask twice.',a:'Answer',to:'answer'},
  {id:'w2',k:'Decision',t:'Warehouse LED retrofit (240 units)',d:'Closed with 3 quotes on the table. Award one, or extend it.',a:'Compare quotes',to:'#/quotes'},
  {id:'w3',k:'Decision',t:'Replace the 300-litre hot-water calorifier in the Block B plant room',d:'Closed with 2 quotes on the table. Award one, or extend it.',a:'Compare quotes',to:'#/quotes'},
  {id:'w4',k:'Approval',t:'Packaging film PO — $12,400',d:'Requested by Priya N. Waiting for your sign-off.',a:'Review',to:'#/approvals'},
  {id:'w5',k:'Receipt',t:'Safety signage pack delivered?',d:'PO-2201 was due 18 Oct. Confirm what arrived.',a:'Confirm',to:'#/goods'},
  {id:'w6',k:'Exception',t:'Invoice INV-8830 is overdue',d:'Opened automatically when the due date passed.',a:'Open',to:'#/exceptions'}],
 grn:[{id:'GR-301',po:'PO-2201',item:'Safety signage pack',supplier:'Safeguard Ltd',due:'2026-10-18',status:'Awaiting'},{id:'GR-300',po:'PO-2200',item:'HVAC filters',supplier:'CleanAir Co',due:'2026-10-09',status:'Received'}],
 exc:[{id:'EX-12',title:'Invoice INV-8830 overdue',ref:'INV-8830',owner:'Finance',opened:'2026-10-09',status:'Open'},{id:'EX-11',title:'Short delivery on PO-2188',ref:'PO-2188',owner:'Operations',opened:'2026-09-28',status:'Resolved'}],
 commits:[{id:'CM-1',name:'Facilities maintenance framework',supplier:'CleanAir Co',amount:60000,used:21400,ends:'2027-03-31',status:'Active'},{id:'CM-2',name:'Pallet racking call-off',supplier:'PalletWorks',amount:25000,used:9300,ends:'2027-01-31',status:'Active'}],
 progs:[{id:'PR-1',name:'Warehouse efficiency 2026',lead:'Marcus T.',budget:120000,spent:62400,status:'Active'},{id:'PR-2',name:'Site safety refresh',lead:'Priya N.',budget:15000,spent:2150,status:'Planning'}],
 groups:[{id:'BG-1',name:'Cleaning consumables',members:4,saving:'8%',status:'Open'},{id:'BG-2',name:'PPE basics',members:6,saving:'11%',status:'Closed'}],
 supply:[{id:'SP-1',item:'Pallet racking bay',supplier:'PalletWorks',price:310,unit:'per bay',status:'Available'},{id:'SP-2',item:'LED high-bay light 150W',supplier:'Brightline Electric',price:96,unit:'each',status:'Available'},{id:'SP-3',item:'Forklift battery 48V',supplier:'Volt & Co',price:4200,unit:'each',status:'Low stock'}],
 suppliers:[{id:'S-1',name:'Brightline Electric',cls:'Electrical & lighting',rating:4.6,status:'Active'},{id:'S-2',name:'Volt & Co',cls:'Electrical & lighting',rating:4.3,status:'Active'},{id:'S-3',name:'CleanAir Co',cls:'HVAC & air',rating:4.4,status:'Active'},{id:'S-4',name:'PalletWorks',cls:'Warehouse & handling',rating:4.2,status:'Active'},{id:'S-5',name:'Safeguard Ltd',cls:'Safety & signage',rating:4.5,status:'Active'}],
 chains:[{id:'CH-1',name:'Up to $5,000',steps:'Line manager',status:'Active'},{id:'CH-2',name:'$5,000 – $25,000',steps:'Line manager → Finance',status:'Active'},{id:'CH-3',name:'Over $25,000',steps:'Line manager → Finance → Director',status:'Active'}],
 classes:[{id:'C-1',name:'Electrical & lighting',kw:'led lamp light lighting electrical cable wiring bulb',status:'Active'},{id:'C-2',name:'HVAC & air',kw:'hvac filter air conditioning duct heating boiler calorifier',status:'Active'},{id:'C-3',name:'Warehouse & handling',kw:'pallet racking forklift battery shelving warehouse',status:'Active'},{id:'C-4',name:'Safety & signage',kw:'safety sign extinguisher helmet ppe fire',status:'Active'},{id:'C-5',name:'Plumbing & water',kw:'pipe water tap sink leak stopcock drain',status:'Active'}]
});
