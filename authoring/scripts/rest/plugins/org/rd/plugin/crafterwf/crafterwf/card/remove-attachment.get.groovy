import plugins.org.rd.plugin.crafterwf.Trello

def trello = new Trello(pluginConfig)

return trello.removeAttachContentFromCard(params.cardId, params.attachmentId)