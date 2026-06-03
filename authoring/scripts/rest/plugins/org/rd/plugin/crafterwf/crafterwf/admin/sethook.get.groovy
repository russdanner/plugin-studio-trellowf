import plugins.org.rd.plugin.crafterwf.Trello

def trello = new Trello(pluginConfig)

return trello.createWebHookWithTrello(params.server, params.siteId, params.boardId) 
