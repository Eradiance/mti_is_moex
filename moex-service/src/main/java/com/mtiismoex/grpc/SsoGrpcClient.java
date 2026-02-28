package com.mtiismoex.grpc;

import com.mtiismoex.grpc.sso.SSOGrpc;
import com.mtiismoex.grpc.sso.ValidateTokenRequest;
import com.mtiismoex.grpc.sso.ValidateTokenResponse;
import io.grpc.ManagedChannel;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public class SsoGrpcClient {

    private static final Logger log = LoggerFactory.getLogger(SsoGrpcClient.class);

    private final SSOGrpc.SSOBlockingStub stub;

    public SsoGrpcClient(ManagedChannel channel) {
        this.stub = SSOGrpc.newBlockingStub(channel);
    }

    /**
     * Validates a JWT token via gRPC call to SSO service.
     *
     * @param token JWT token string
     * @return TokenValidationResult with validity and user info
     */
    public TokenValidationResult validateToken(String token) {
        try {
            ValidateTokenResponse response = stub.validateToken(
                    ValidateTokenRequest.newBuilder().setToken(token).build()
            );
            return new TokenValidationResult(response.getValid(), response.getUserId(), response.getEmail());
        } catch (Exception e) {
            log.error("gRPC validateToken error: {}", e.getMessage());
            return new TokenValidationResult(false, 0, null);
        }
    }

    public record TokenValidationResult(boolean valid, long userId, String email) {}
}
