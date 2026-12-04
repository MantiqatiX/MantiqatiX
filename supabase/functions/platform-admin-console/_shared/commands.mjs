const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BUSINESS_ACTIONS=new Set(["UPDATE","DEACTIVATE","RESTORE"]);

/**
 * @param {unknown} body
 * @returns {{ok:true,value:{businessId:string,businessAction:"UPDATE"|"DEACTIVATE"|"RESTORE",name:string|null}}|{ok:false,error:string}}
 */
export function parseBusinessAdminCommand(body){
  if(!body||typeof body!=="object"||Array.isArray(body))return {ok:false,error:"INVALID_BODY"};
  const input=/** @type {Record<string,unknown>} */ (body);
  const businessId=typeof input.businessId==="string"?input.businessId.trim():"";
  const businessAction=typeof input.businessAction==="string"?input.businessAction.trim().toUpperCase():"";
  if(!UUID.test(businessId))return {ok:false,error:"INVALID_BUSINESS_ID"};
  if(!BUSINESS_ACTIONS.has(businessAction))return {ok:false,error:"INVALID_BUSINESS_ACTION"};
  let name=null;
  if(businessAction==="UPDATE"){
    name=typeof input.name==="string"?input.name.trim():"";
    if(Array.from(name).length<2||Array.from(name).length>120||/[\u0000-\u001f\u007f]/.test(name))
      return {ok:false,error:"INVALID_BUSINESS_NAME"};
  }
  return {ok:true,value:{businessId,businessAction,name}};
}
