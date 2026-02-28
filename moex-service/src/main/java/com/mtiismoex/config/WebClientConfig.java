package com.mtiismoex.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.reactive.function.client.WebClient;

@Configuration
public class WebClientConfig {

    @Value("${moex.iss.base-url}")
    private String moexBaseUrl;

    @Bean
    public WebClient moexWebClient() {
        return WebClient.builder()
                .baseUrl(moexBaseUrl)
                .defaultHeader("Accept", "application/json")
                .build();
    }
}
