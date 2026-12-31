// Keep the three story slots stable. Test drives have a separate physics
// index (see test_chassis in sim) and never migrate a save to a new slot.
export const fleet=[
 {id:'hatch',kind:0,physics:3,name:'온새 EV',label:'ONSAE EV',w:1.77,l:4.08,h:1.50,r:.325,seat:[-.35,.545,-.025],eye:.29,reach:.445},
 {id:'sport',kind:1,physics:4,name:'선율 GT',label:'SEONYUL GT',w:1.88,l:4.58,h:1.31,r:.352,seat:[-.36,.325,.245],eye:.275,reach:.433},
 {id:'van',kind:2,physics:5,name:'이음 V',label:'IEUM V',w:1.95,l:5.25,h:2.02,r:.352,seat:[-.42,.785,-1.175],eye:.31,reach:.453},
 {id:'sedan',kind:1,physics:6,name:'세단',label:'SEDAN',w:1.82,l:4.88,h:1.45,r:.35,seat:[-.37,.475,.065],eye:.292,reach:.442},
 {id:'taxi',kind:1,physics:7,name:'서울 택시',label:'SEOUL TAXI',w:1.82,l:4.88,h:1.59,r:.35,seat:[-.37,.475,.065],eye:.292,reach:.442},
 {id:'patrol',kind:1,physics:8,name:'순찰차',label:'PATROL',w:1.82,l:4.88,h:1.61,r:.35,seat:[-.37,.475,.065],eye:.292,reach:.442},
 {id:'suv',kind:1,physics:9,name:'SUV',label:'SUV',w:1.91,l:4.76,h:1.69,r:.368,seat:[-.37,.665,.025],eye:.305,reach:.447},
 {id:'truck',kind:2,physics:10,name:'화물차',label:'CARGO',w:1.91,l:5.22,h:2.28,r:.345,seat:[-.42,1.035,-1.315],eye:.27,reach:.428},
 {id:'bus',kind:2,physics:11,name:'시내버스',label:'CITY BUS',w:2.5,l:11.58,h:3.23,r:.485,seat:[-.72,1.005,-4.715],eye:.33,reach:.457},
 {id:'scooter',kind:0,physics:12,name:'스쿠터',label:'SCOOTER',w:.76,l:1.98,h:1.19,r:.245,seat:[0,.82,.25],eye:.42,reach:.49}
] as const
export type FleetModel=typeof fleet[number]
export const vehicleById=(id:string|null)=>fleet.find(m=>m.id===id)
