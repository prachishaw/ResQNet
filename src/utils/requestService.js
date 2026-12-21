// Local demo adapter. Replace this module with a secured API adapter when backend services are ready.
export const requestService={
  create(current,request){return [request,...current]},
  update(current,id,patch){return current.map(item=>item.id===id?{...item,...patch}:item)},
  search(items,query){const q=query.trim().toLowerCase();return q?items.filter(item=>`${item.id} ${item.category} ${item.location} ${item.status}`.toLowerCase().includes(q)):items}
};
