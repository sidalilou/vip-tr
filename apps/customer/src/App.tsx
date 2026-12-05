import React,{useMemo,useState}from"react";
import{ScrollView,Text,TextInput,View,TouchableOpacity,StyleSheet,Switch}from"react-native";
import{exampleFleet,recommendVehicle,suitableVehicles,bookingSchema,parseLocalTime,parseStopsDraft,tripSummary,type BookingInput}from"@vip/shared";
const API=process.env.EXPO_PUBLIC_API_URL||"http://localhost:3001";
const initial:BookingInput={service:"TRANSFER",pickup:"",destination:"",flightNumber:"",pickupLocal:"",timezone:"America/Los_Angeles",endLocal:"",stops:[],passengers:1,luggage:0,vehicleId:"sedan",contactName:"",phone:"",email:"",company:"",notes:""};
export default function App(){
 const[data,setData]=useState(initial);const[stopsDraft,setStopsDraft]=useState("");const[summary,setSummary]=useState(false);const[reference,setReference]=useState("");const[emailStatus,setEmailStatus]=useState("");const[error,setError]=useState("");const[busy,setBusy]=useState(false);
 const recommendation=useMemo(()=>recommendVehicle(exampleFleet,data.passengers,data.luggage),[data.passengers,data.luggage]);
 const vehicles=suitableVehicles(exampleFleet,data.passengers,data.luggage);
 function set<K extends keyof BookingInput>(key:K,value:BookingInput[K]){setData(v=>{const next={...v,[key]:value};if(key==="passengers")next.vehicleId=recommendVehicle(exampleFleet,value as number,v.luggage)?.id||v.vehicleId;if(key==="luggage")next.vehicleId=recommendVehicle(exampleFleet,v.passengers,value as number)?.id||v.vehicleId;return next})}
 async function submit(){setBusy(true);setError("");try{const body=bookingSchema.parse({...data,passengers:Number(data.passengers),luggage:Number(data.luggage)});parseLocalTime(body.pickupLocal,body.timezone);const r=await fetch(`${API}/api/bookings`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});const result=await r.json();if(!r.ok)throw new Error(result.error||"Unable to submit");setEmailStatus(result.notificationStatus==="SENT"?"A request receipt email was sent.":"We could not confirm email delivery; dispatch will need to follow up.");setReference(result.reference)}catch(e){setError(e instanceof Error?e.message:"Please check your information")}finally{setBusy(false)}}
 if(reference)return<View style={styles.center}><Text style={styles.kicker}>REQUEST RECEIVED</Text><Text style={styles.title}>{reference}</Text><Text style={styles.body}>This is a transportation request, not a confirmed booking. Dispatch will review availability and send a quote.</Text><Text accessibilityRole="alert">{emailStatus}</Text></View>;
 return<ScrollView contentContainerStyle={styles.page}><Text style={styles.kicker}>VIP TRANSPORTATION</Text><Text style={styles.title}>{summary?"Review your journey":"Plan your journey"}</Text><Text style={styles.notice}>Submitting does not confirm availability or a reservation.</Text>
 {!summary?<View style={styles.form}>
 <View style={styles.row}><TouchableOpacity style={[styles.choice,data.service==="TRANSFER"&&styles.choiceActive]} onPress={()=>{setStopsDraft("");setData(v=>({...v,service:"TRANSFER",endLocal:"",stops:[]}))}}><Text>Transfer</Text></TouchableOpacity><TouchableOpacity style={[styles.choice,data.service==="CHARTER"&&styles.choiceActive]} onPress={()=>set("service","CHARTER")}><Text>Charter</Text></TouchableOpacity></View>
 <Text style={styles.label}>Pickup</Text><TextInput style={styles.input} value={data.pickup} onChangeText={v=>set("pickup",v)} placeholder="Address or airport"/>
 <Text style={styles.label}>Destination</Text><TextInput style={styles.input} value={data.destination} onChangeText={v=>set("destination",v)} placeholder="Destination"/>
 <Text style={styles.label}>Flight number (optional)</Text><TextInput style={styles.input} value={data.flightNumber} onChangeText={v=>set("flightNumber",v)} placeholder="UA1420"/>
 <Text style={styles.label}>Departure (YYYY-MM-DDTHH:mm)</Text><TextInput style={styles.input} value={data.pickupLocal} onChangeText={v=>set("pickupLocal",v)} placeholder="2026-11-18T15:15"/>
 <Text style={styles.label}>Pickup timezone</Text><TextInput style={styles.input} value={data.timezone} onChangeText={v=>set("timezone",v)} placeholder="America/Los_Angeles"/>
 {data.service==="CHARTER"&&<><Text style={styles.label}>Estimated end</Text><TextInput style={styles.input} value={data.endLocal} onChangeText={v=>set("endLocal",v)} placeholder="2026-12-05T18:00"/><Text style={styles.label}>Stops, one per line</Text><TextInput style={[styles.input,styles.textarea]} multiline value={stopsDraft} onChangeText={v=>{setStopsDraft(v);set("stops",parseStopsDraft(v))}}/></>}
 <View style={styles.row}><View style={styles.half}><Text style={styles.label}>Passengers</Text><TextInput style={styles.input} keyboardType="number-pad" value={String(data.passengers)} onChangeText={v=>set("passengers",Number(v)||1)}/></View><View style={styles.half}><Text style={styles.label}>Large bags</Text><TextInput style={styles.input} keyboardType="number-pad" value={String(data.luggage)} onChangeText={v=>set("luggage",Number(v)||0)}/></View></View>
 <Text style={styles.label}>Vehicle</Text>{vehicles.map(v=><TouchableOpacity key={v.id} style={[styles.choice,data.vehicleId===v.id&&styles.choiceActive]} onPress={()=>set("vehicleId",v.id)}><Text>{v.name}{recommendation?.id===v.id?" — recommended":""}</Text></TouchableOpacity>)}
 <Text style={styles.assumption}>Illustrative capacities and amenities only. The operator must configure and verify vehicles.</Text>
 <Text style={styles.label}>Contact name</Text><TextInput style={styles.input} value={data.contactName} onChangeText={v=>set("contactName",v)}/>
 <Text style={styles.label}>Phone</Text><TextInput style={styles.input} value={data.phone} onChangeText={v=>set("phone",v)} keyboardType="phone-pad"/>
 <Text style={styles.label}>Email</Text><TextInput style={styles.input} value={data.email} onChangeText={v=>set("email",v)} keyboardType="email-address" autoCapitalize="none"/>
 <Text style={styles.label}>Company (optional)</Text><TextInput style={styles.input} value={data.company} onChangeText={v=>set("company",v)}/>
 <Text style={styles.label}>Notes (optional)</Text><TextInput style={[styles.input,styles.textarea]} multiline value={data.notes} onChangeText={v=>set("notes",v)}/>
 </View>:<View style={styles.summaryCard}>{(()=>{try{return tripSummary(data,exampleFleet.find(v=>v.id===data.vehicleId)||recommendation!).map((line,i)=><Text key={i}>{line}</Text>)}catch{return <Text>Check the trip details before submission.</Text>}})()}</View>}
 {error?<Text style={styles.error} accessibilityRole="alert">{error}</Text>:null}
 <View style={styles.actions}>{summary&&<TouchableOpacity style={styles.secondary} onPress={()=>setSummary(false)}><Text>Back</Text></TouchableOpacity>}<TouchableOpacity style={styles.primary} disabled={busy||(!summary&&vehicles.length===0)} onPress={()=>summary?submit():setSummary(true)}><Text style={styles.primaryText}>{busy?"Submitting…":summary?"Submit request":"Review summary"}</Text></TouchableOpacity></View>
 </ScrollView>
}
const styles={
 page:{padding:32,paddingBottom:80,background:"#f5f2ea",minHeight:"100%"},
 center:{flex:1,alignItems:"center" as const,justifyContent:"center" as const,padding:32,background:"#f5f2ea"},
 kicker:{letterSpacing:2,fontSize:12,fontWeight:"700" as const},
 title:{fontFamily:"Georgia",fontSize:38,marginVertical:18},
 notice:{color:"#68685f",marginBottom:24},form:{gap:10},
 label:{fontWeight:"700" as const,marginTop:8},
 input:{borderWidth:1,borderColor:"#bbb",background:"#fff",padding:12,marginTop:4},
 textarea:{minHeight:90,textAlignVertical:"top" as const},
 row:{flexDirection:"row" as const,gap:10},half:{flex:1},
 choice:{borderWidth:1,borderColor:"#bbb",padding:12,marginVertical:4,flex:1},
 choiceActive:{borderColor:"#b59a66",background:"#eee5d1"},
 assumption:{color:"#68685f",fontSize:12,marginVertical:12},
 summaryCard:{background:"#fff",padding:20,gap:10},
 actions:{flexDirection:"row" as const,gap:10,marginTop:24},
 primary:{background:"#b59a66",padding:16,alignItems:"center" as const,flex:1},
 primaryText:{color:"#fff",fontWeight:"700" as const},
 secondary:{borderWidth:1,borderColor:"#171815",padding:16},
 body:{fontSize:18,textAlign:"center" as const,lineHeight:28},
 error:{color:"#9b241f",marginTop:12}
};
