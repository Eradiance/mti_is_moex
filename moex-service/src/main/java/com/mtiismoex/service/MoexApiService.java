package com.mtiismoex.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.mtiismoex.model.HistoryEntry;
import com.mtiismoex.model.SecurityInfo;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

import java.util.ArrayList;
import java.util.List;

@Service
public class MoexApiService {

    private static final Logger log = LoggerFactory.getLogger(MoexApiService.class);

    private final WebClient webClient;

    public MoexApiService(WebClient moexWebClient) {
        this.webClient = moexWebClient;
    }

    /**
     * Returns a predefined list of popular MOEX securities.
     * For stocks: engine=stock, market=shares, board=TQBR
     * For currencies: engine=currency, market=selt, board=CETS
     */
    public List<SecurityInfo> getPopularSecurities() {
        List<SecurityInfo> result = new ArrayList<>();

        // Popular stocks
        result.add(new SecurityInfo("SBER", "Сбербанк", "ПАО Сбербанк", "stock", "shares", "TQBR"));
        result.add(new SecurityInfo("GAZP", "Газпром", "ПАО Газпром", "stock", "shares", "TQBR"));
        result.add(new SecurityInfo("LKOH", "Лукойл", "ПАО НК Лукойл", "stock", "shares", "TQBR"));
        result.add(new SecurityInfo("GMKN", "ГМК НорНик", "ПАО ГМК Норильский никель", "stock", "shares", "TQBR"));
        result.add(new SecurityInfo("YDEX", "Яндекс", "МКПАО Яндекс", "stock", "shares", "TQBR"));
        result.add(new SecurityInfo("ROSN", "Роснефть", "ПАО НК Роснефть", "stock", "shares", "TQBR"));
        result.add(new SecurityInfo("MGNT", "Магнит", "ПАО Магнит", "stock", "shares", "TQBR"));
        result.add(new SecurityInfo("TATN", "Татнефть", "ПАО Татнефть", "stock", "shares", "TQBR"));

        return result;
    }

    /**
     * Fetches historical OHLCV data from MOEX ISS API.
     *
     * @param engine  e.g. "stock" or "currency"
     * @param market  e.g. "shares" or "selt"
     * @param boardId e.g. "TQBR" or "CETS"
     * @param secid   security ID, e.g. "SBER"
     * @param from    date from in YYYY-MM-DD
     * @param till    date till in YYYY-MM-DD
     */
    public List<HistoryEntry> getHistory(String engine, String market, String boardId,
                                          String secid, String from, String till) {
        List<HistoryEntry> all = new ArrayList<>();
        int start = 0;
        final int pageSize = 100;

        while (true) {
            String url = String.format(
                    "/history/engines/%s/markets/%s/boards/%s/securities/%s.json?from=%s&till=%s&limit=%d&start=%d",
                    engine, market, boardId, secid, from, till, pageSize, start
            );
            log.info("Fetching MOEX history: {}", url);

            try {
                JsonNode root = webClient.get()
                        .uri(url)
                        .retrieve()
                        .bodyToMono(JsonNode.class)
                        .block();

                if (root == null) break;

                List<HistoryEntry> page = parseHistory(root);
                if (page.isEmpty()) break;

                all.addAll(page);
                if (page.size() < pageSize) break;  // last page
                start += pageSize;

            } catch (Exception e) {
                log.error("Error fetching MOEX history for {}: {}", secid, e.getMessage());
                break;
            }
        }

        return all;
    }

    private List<HistoryEntry> parseHistory(JsonNode root) {
        List<HistoryEntry> entries = new ArrayList<>();

        JsonNode history = root.path("history");
        JsonNode columns = history.path("columns");
        JsonNode data = history.path("data");

        if (columns.isMissingNode() || data.isMissingNode()) {
            return entries;
        }

        // Build column index map
        int tradeDateIdx = -1, secidIdx = -1, openIdx = -1, highIdx = -1,
                lowIdx = -1, closeIdx = -1, volumeIdx = -1, valueIdx = -1;

        for (int i = 0; i < columns.size(); i++) {
            switch (columns.get(i).asText()) {
                case "TRADEDATE" -> tradeDateIdx = i;
                case "SECID"     -> secidIdx = i;
                case "OPEN"      -> openIdx = i;
                case "HIGH"      -> highIdx = i;
                case "LOW"       -> lowIdx = i;
                case "CLOSE"     -> closeIdx = i;
                case "VOLUME"    -> volumeIdx = i;
                case "VALUE"     -> valueIdx = i;
            }
        }

        for (JsonNode row : data) {
            String tradeDate = tradeDateIdx >= 0 ? row.get(tradeDateIdx).asText() : null;
            String secid     = secidIdx >= 0     ? row.get(secidIdx).asText()     : null;
            Double open      = getDoubleOrNull(row, openIdx);
            Double high      = getDoubleOrNull(row, highIdx);
            Double low       = getDoubleOrNull(row, lowIdx);
            Double close     = getDoubleOrNull(row, closeIdx);
            Double volume    = getDoubleOrNull(row, volumeIdx);
            Double value     = getDoubleOrNull(row, valueIdx);

            if (tradeDate != null && close != null) {
                entries.add(new HistoryEntry(tradeDate, secid, open, high, low, close, volume, value));
            }
        }

        return entries;
    }

    private Double getDoubleOrNull(JsonNode row, int idx) {
        if (idx < 0 || idx >= row.size()) return null;
        JsonNode node = row.get(idx);
        return node.isNull() ? null : node.asDouble();
    }
}
