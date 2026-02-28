package com.mtiismoex.security;

import com.mtiismoex.grpc.SsoGrpcClient;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

@Component
public class JwtAuthFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(JwtAuthFilter.class);
    private static final String BEARER_PREFIX = "Bearer ";

    private final SsoGrpcClient ssoGrpcClient;

    public JwtAuthFilter(SsoGrpcClient ssoGrpcClient) {
        this.ssoGrpcClient = ssoGrpcClient;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        String authHeader = request.getHeader("Authorization");

        if (authHeader == null || !authHeader.startsWith(BEARER_PREFIX)) {
            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            response.setContentType("application/json");
            response.getWriter().write("{\"error\":\"missing or invalid Authorization header\"}");
            return;
        }

        String token = authHeader.substring(BEARER_PREFIX.length());
        SsoGrpcClient.TokenValidationResult result = ssoGrpcClient.validateToken(token);

        if (!result.valid()) {
            log.warn("Invalid token attempt");
            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            response.setContentType("application/json");
            response.getWriter().write("{\"error\":\"invalid or expired token\"}");
            return;
        }

        // Pass user info downstream via request attributes
        request.setAttribute("userId", result.userId());
        request.setAttribute("userEmail", result.email());

        filterChain.doFilter(request, response);
    }
}
