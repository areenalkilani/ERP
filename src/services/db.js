import { supabase } from '../lib/supabase.js';

const selectByProject = (table, projectId) =>
  supabase.from(table).select('*').eq('project_id', projectId).is('archived_at', null);

export async function listProjects() {
  return supabase
    .from('projects')
    .select('*')
    .is('archived_at', null)
    .order('created_at', { ascending: false });
}

export async function createProject({ name, pin }) {
  return supabase.rpc('create_project_with_pin', { project_name: name, project_pin: pin });
}

export async function verifyProjectPin(projectId, pin) {
  return supabase.rpc('verify_project_pin', { check_project_id: projectId, project_pin: pin });
}

export async function getProject(projectId) {
  return supabase.from('projects').select('*').eq('id', projectId).single();
}

export async function listTransactions(projectId) {
  const query = supabase
    .from('transactions')
    .select('*')
    .is('archived_at', null)
    .order('date', { ascending: false });

  return projectId ? query.eq('project_id', projectId) : query;
}

export async function saveTransaction(payload) {
  const data = payload.id ? payload : { ...payload, id: undefined };
  return supabase.from('transactions').upsert(data).select().single();
}

export async function archiveRow(table, id) {
  return supabase.from(table).update({ archived_at: new Date().toISOString() }).eq('id', id);
}

export async function hardDeleteRow(table, id) {
  return supabase.from(table).delete().eq('id', id);
}

export async function listMaterialSettings(projectId) {
  return selectByProject('material_settings', projectId).order('name');
}

export async function saveMaterialSetting(payload) {
  return supabase.from('material_settings').upsert(payload).select().single();
}

export async function listMaterials(projectId) {
  return supabase
    .from('materials')
    .select('*, material_settings(name, unit_type, pieces_per_container)')
    .eq('project_id', projectId)
    .is('archived_at', null)
    .order('date', { ascending: false });
}

export async function saveMaterial(payload) {
  return supabase.from('materials').upsert(payload).select().single();
}

export async function listWorkers(projectId) {
  return selectByProject('workers', projectId).order('name');
}

export async function saveWorker(payload) {
  return supabase.from('workers').upsert(payload).select().single();
}

export async function listWorkerRates(projectId) {
  return supabase
    .from('worker_task_types')
    .select('*')
    .eq('project_id', projectId)
    .is('archived_at', null)
    .order('task_type');
}

export async function saveWorkerRate(payload) {
  return supabase.from('worker_task_types').upsert(payload).select().single();
}

export async function listWorkerTasks(projectId) {
  return supabase
    .from('worker_tasks')
    .select('*, workers(name), material_settings(name, unit_type, pieces_per_container)')
    .eq('project_id', projectId)
    .is('archived_at', null)
    .order('date', { ascending: false });
}

export async function saveWorkerTask(payload) {
  return supabase.from('worker_tasks').upsert(payload).select().single();
}

export async function listCustomers(projectId) {
  return selectByProject('customers', projectId).order('name');
}

export async function saveCustomer(payload) {
  return supabase.from('customers').upsert(payload).select().single();
}

export async function listCustomerProducts(projectId) {
  return supabase
    .from('customer_products')
    .select('*, customers(name)')
    .eq('project_id', projectId)
    .is('archived_at', null)
    .order('product_type');
}

export async function saveCustomerProduct(payload) {
  return supabase.from('customer_products').upsert(payload).select().single();
}

export async function listCustomerRecords(projectId) {
  return supabase
    .from('customer_records')
    .select('*, customers(name)')
    .eq('project_id', projectId)
    .is('archived_at', null)
    .order('date', { ascending: false });
}

export async function saveCustomerRecord(payload) {
  return supabase.from('customer_records').upsert(payload).select().single();
}
