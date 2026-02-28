package com.mtiismoex.model;

import com.fasterxml.jackson.annotation.JsonProperty;

public record SecurityInfo(
        @JsonProperty("secid") String secid,
        @JsonProperty("shortname") String shortname,
        @JsonProperty("name") String name,
        @JsonProperty("engine") String engine,
        @JsonProperty("market") String market,
        @JsonProperty("boardid") String boardid
) {}
