package com.mtiismoex.controller;

import com.mtiismoex.model.HistoryEntry;
import com.mtiismoex.model.SecurityInfo;
import com.mtiismoex.service.MoexApiService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class SecuritiesController {

    private final MoexApiService moexApiService;

    public SecuritiesController(MoexApiService moexApiService) {
        this.moexApiService = moexApiService;
    }

    /**
     * GET /api/securities
     * Returns list of popular MOEX securities (stocks + currencies).
     */
    @GetMapping("/securities")
    public ResponseEntity<List<SecurityInfo>> getSecurities() {
        return ResponseEntity.ok(moexApiService.getPopularSecurities());
    }

    /**
     * GET /api/history?secid=SBER&engine=stock&market=shares&boardid=TQBR&from=2024-01-01&till=2024-12-31
     * Returns OHLCV history for a given security and date range.
     */
    @GetMapping("/history")
    public ResponseEntity<?> getHistory(
            @RequestParam String secid,
            @RequestParam(defaultValue = "stock") String engine,
            @RequestParam(defaultValue = "shares") String market,
            @RequestParam(defaultValue = "TQBR") String boardid,
            @RequestParam String from,
            @RequestParam String till
    ) {
        if (secid.isBlank() || from.isBlank() || till.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "secid, from, till are required"));
        }

        List<HistoryEntry> history = moexApiService.getHistory(engine, market, boardid, secid, from, till);
        return ResponseEntity.ok(history);
    }

    /**
     * GET /api/health
     * Health check endpoint.
     */
    @GetMapping("/health")
    public ResponseEntity<Map<String, String>> health() {
        return ResponseEntity.ok(Map.of("status", "ok", "service", "moex-service"));
    }
}
