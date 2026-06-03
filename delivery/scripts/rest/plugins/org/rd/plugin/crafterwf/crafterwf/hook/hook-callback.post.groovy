import java.net.HttpURLConnection
import java.net.URL

/**
 * This script assumes Studio is running on localhost and that
 * The kan ban board cache we are clearing is in the same site
 */
try{
    def siteId = siteContext.siteName
    def studioServer = "http://localhost:8080"
    def apiUrl = "${studioServer}/studio/api/2/plugin/script/plugins/org/rd/plugin/crafterwf/crafterwf/cache/clear.json?siteId=${siteId}"
    def studioJwtToken = pluginConfig.getString("studioJwtToken")

    HttpURLConnection conn = (HttpURLConnection) new URL(apiUrl).openConnection()
    conn.setRequestMethod('GET')
    conn.setConnectTimeout(30000)
    conn.setReadTimeout(60000)
    conn.setRequestProperty('Authorization', "Bearer ${studioJwtToken}")

    int code = conn.getResponseCode()
    if (code >= HttpURLConnection.HTTP_BAD_REQUEST) {
        def err = conn.getErrorStream() != null ? conn.getErrorStream().getText('UTF-8') : ''
        logger.warn("Studio cache clear returned {}: {}", code, err)
    }
    conn.disconnect()

}
catch(err) {
    logger.error("Error on notify from Trello", err)
}
return [ message: "Notified"]
