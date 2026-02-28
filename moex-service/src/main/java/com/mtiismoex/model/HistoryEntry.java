package com.mtiismoex.model;

import com.fasterxml.jackson.annotation.JsonProperty;

public record HistoryEntry(
        @JsonProperty("TRADEDATE") String tradeDate,
        @JsonProperty("SECID") String secid,
        @JsonProperty("OPEN") Double open,
        @JsonProperty("HIGH") Double high,
        @JsonProperty("LOW") Double low,
        @JsonProperty("CLOSE") Double close,
        @JsonProperty("VOLUME") Double volume,
        @JsonProperty("VALUE") Double value
) {}
