import plugins.org.rd.plugin.crafterwf.Trello

def trello = new Trello(pluginConfig)

return trello.moveCard(params.boardId, params.listId, params.cardId, params.index)