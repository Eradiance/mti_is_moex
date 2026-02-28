package com.mtiismoex.config;

import com.mtiismoex.grpc.SsoGrpcClient;
import io.grpc.ManagedChannel;
import io.grpc.ManagedChannelBuilder;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class GrpcConfig {

    @Value("${sso.grpc.host}")
    private String ssoHost;

    @Value("${sso.grpc.port}")
    private int ssoPort;

    @Bean
    public ManagedChannel ssoChannel() {
        return ManagedChannelBuilder
                .forAddress(ssoHost, ssoPort)
                .usePlaintext()
                .build();
    }

    @Bean
    public SsoGrpcClient ssoGrpcClient(ManagedChannel ssoChannel) {
        return new SsoGrpcClient(ssoChannel);
    }
}
