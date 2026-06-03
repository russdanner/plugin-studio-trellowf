import plugins.org.rd.plugin.crafterwf.Trello

def trello = new Trello(pluginConfig)

trello.clearCache(params.id)
