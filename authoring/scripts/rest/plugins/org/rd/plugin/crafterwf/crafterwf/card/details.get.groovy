import plugins.org.rd.plugin.crafterwf.Trello

def trello = new Trello(pluginConfig)

return trello.getDetailsForCard(params.cardId)