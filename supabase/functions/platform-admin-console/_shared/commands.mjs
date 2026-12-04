const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BUSINESS_ACTIONS=new Set(["UPDATE","DEACTIVATE","RESTORE"]);

export function parseBusinessAdminCommand(body){
  if(!body||typeof body!=="object"||Array.isArray(body))return {ok:false,error:"INVALID_BODY"};
  const businessId=typeof body.businessId==="string"?body.businessId.trim():"";
  const businessAction=typeof body.businessAction==="string"?body.businessAction.trim().toUpperCase():"";
  if(!UUID.test(businessId))return {ok:false,error:"INVALID_BUSINESS_ID"};
  if(!BUSINESS_ACTIONS.has(businessAction))return {ok:false,error:"INVALID_BUSINESS_ACTION"};
  let name=null;
  if(businessAction==="UPDATE"){
    name=typeof body.name==="string"?body.name.trim():"";
    if(Array.from(name).length<2||Array.from(name).length>120||/[\u0000-\u001f\u007f]/.test(name))
      return {ok:false,error:"INVALID_BUSINESS_NAME"};
  }
  return {ok:true,value:{businessId,businessAction,name}};
}
