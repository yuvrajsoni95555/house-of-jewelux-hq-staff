import { RATES, STATES } from './gst.js';

/* Simple records. Column names come only from this file, never from the request.
   Field: [column, label, type, extra]. type: text, long, money, date, check, select (extra = options), ref (extra = [table, label column]). A trailing * on the label means required. more: columns the form folds away. */
export const ENTITIES = {
  products: { title: 'Products', module: 'products', more: ['care','warranty','certification','hallmark','seo_title','seo_description'], fields: [
    ['name','Name*','text'], ['slug','Web address name*','text'], ['department','Department*','select',['jewellery','clothing']], ['make_type','Made*','select',['ready','custom']], ['status','Status*','select',['draft','active','archived']],
    ['description','Description','long'], ['care','Care','long'], ['warranty','Warranty','text'], ['certification','Certification','text'], ['hallmark','Hallmark','text'], ['seo_title','SEO title','text'], ['seo_description','SEO description','long'],
    ['kind','Website category','text'], ['collection','Website collection','select',['men','women']], ['hsn','HSN code','text'], ['gst_percent','GST % (included in price)','select',RATES]] },
  variants: { title: 'Variants & prices', module: 'products', table: 'product_variants', fields: [
    ['sku','SKU*','text'], ['product_id','Product*','ref',['products','name']], ['price_paise','Selling price ₹*','money'], ['cost_paise','Cost price ₹','money'], ['color_name','Colour','text'], ['size_name','Size','text'],
    ['metal','Metal','text'], ['purity','Purity','text'], ['gemstone','Gemstone','text'], ['weight','Weight','text'], ['dimensions','Dimensions','text'], ['finish','Finish','text']] },
  customers: { title: 'Customers', module: 'customers', fields: [
    ['name','Name*','text'], ['phone','Phone','text'], ['email','Email','text'], ['address','Address','long'], ['city','City','text'], ['state','State','select',Object.keys(STATES)], ['pin_code','PIN code','text'], ['gstin','GSTIN (business customers)','text'], ['vip','VIP','check'], ['marketing_consent','Marketing consent','check'], ['notes','Notes','long']] },
  enquiries: { title: 'Custom jewellery', module: 'customers', fields: [
    ['title','Request*','text'], ['customer_id','Customer*','ref',['customers','name']], ['stage','Stage*','select',['new','quoted','design','approved','production','quality_check','dispatched','delivered','closed']], ['metal','Metal','text'], ['gemstone','Gemstone','text'], ['quote_paise','Quotation ₹','money'], ['due_date','Estimated date','date'], ['notes','Notes','long']] },
  suppliers: { title: 'Suppliers', module: 'inventory', fields: [['name','Name*','text'], ['phone','Phone','text'], ['email','Email','text'], ['notes','Notes','long']] },
  projects: { title: 'Projects', module: 'projects', fields: [
    ['name','Name*','text'], ['kind','Type*','select',['design','photography','website','marketing','other']], ['status','Status*','select',['planned','active','on_hold','done']], ['deadline','Deadline','date'], ['budget_paise','Budget ₹','money']] },
  tasks: { title: 'Tasks', module: 'projects', fields: [
    ['title','Task*','text'], ['project_id','Project*','ref',['projects','name']], ['status','Status*','select',['todo','doing','review','done']], ['priority','Priority*','select',['normal','high','low']], ['assignee','Assigned to','text'], ['due_date','Due','date'], ['notes','Notes','long']] },
  expenses: { title: 'Expenses', module: 'finance', fields: [
    ['category','Category*','text'], ['spent_on','Date*','date'], ['amount_paise','Amount ₹*','money'], ['supplier_id','Supplier','ref',['suppliers','name']], ['description','Description','long']] },
};
