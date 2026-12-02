import { inject, Injectable } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { backgroundContext } from "./live-poll.service";
import { AppNotification, CaseDocument, Communication, CommunicationCategory, Deadline, DocumentRequest, IngestionItem, IngestionReview, PendingItem, ProfileSummary, TimelineEvent, User } from "./models";
@Injectable({providedIn:"root"})
export class ProductService{
  private http=inject(HttpClient);
  agenda(from:string,to:string){return this.http.get<Deadline[]>("/api/agenda",{params:{from,to}});}
  addDeadline(caseId:string,data:object){return this.http.post<Deadline>(`/api/cases/${caseId}/deadlines`,data);}
  deadlineStatus(id:string,status:string){return this.http.patch(`/api/deadlines/${id}`,{status});}
  communications(caseId:string){return this.http.get<Communication[]>(`/api/cases/${caseId}/communications`);}
  sendCommunication(caseId:string,message:string,channel:string,category:CommunicationCategory="STATUS_UPDATE"){return this.http.post<Communication>(`/api/cases/${caseId}/communications`,{message,channel,category});}
  timeline(caseId:string){return this.http.get<TimelineEvent[]>(`/api/cases/${caseId}/timeline`);}
  pending(){return this.http.get<PendingItem[]>("/api/pending");}
  caseDeadlines(caseId:string){return this.http.get<Deadline[]>(`/api/cases/${caseId}/deadlines`);}
  profileSummary(){return this.http.get<ProfileSummary>("/api/users/me/summary");}
  documents(caseId:string){return this.http.get<CaseDocument[]>(`/api/cases/${caseId}/documents`);}
  uploadDocument(caseId:string,file:File,meta:{title:string;description:string;category:string;visibility:string;requestId?:string}){const f=new FormData();f.append("file",file);Object.entries(meta).forEach(([k,v])=>{if(v!==undefined)f.append(k,v);});return this.http.post(`/api/cases/${caseId}/documents`,f);}
  requests(){return this.http.get<DocumentRequest[]>("/api/document-requests");}
  requestDocument(caseId:string,data:object){return this.http.post(`/api/cases/${caseId}/document-requests`,data);}
  notifications(limit:number,after?:AppNotification){const params:Record<string,string>={limit:String(limit)};if(after){params["before"]=after.createdAt;params["beforeId"]=after.id;}return this.http.get<AppNotification[]>("/api/notifications",{params});}
  /** Primera página de notificaciones como consulta de fondo: no renueva la sesión por inactividad. */
  pollNotifications(limit:number){return this.http.get<AppNotification[]>("/api/notifications",{params:{limit:String(limit)},context:backgroundContext()});}
  pollCommunications(caseId:string){return this.http.get<Communication[]>(`/api/cases/${caseId}/communications`,{context:backgroundContext()});}
  readNotification(id:string){return this.http.patch<{id:string;readAt:string}>(`/api/notifications/${id}/read`,{});}
  ingestion(){return this.http.get<IngestionItem[]>("/api/ingestion");}
  ingestText(data:object){return this.http.post("/api/ingestion/text",data);}
  ingestFile(file:File,caseId?:string){const form=new FormData();form.append("file",file);if(caseId)form.append("caseId",caseId);return this.http.post("/api/ingestion/file",form);}
  review(id:string,data:IngestionReview){return this.http.patch(`/api/ingestion/${id}/review`,data);}
  createClient(data:{name:string;email:string;phone:string}){return this.http.post<{id:string;name:string;email:string;temporaryPassword?:string;deliveryStatus:"DELIVERED"|"PENDING"|"FAILED"}>("/api/users/clients",data);}
  updateProfile(data:{name:string;email:string;phone:string}){return this.http.patch<User>("/api/users/me",data);}
}
