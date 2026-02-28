FROM golang:1.23-alpine AS builder

# Install protoc and plugins
RUN apk add --no-cache protobuf-dev curl git
RUN go install google.golang.org/protobuf/cmd/protoc-gen-go@v1.34.1
RUN go install google.golang.org/grpc/cmd/protoc-gen-go-grpc@v1.3.0

WORKDIR /app

# Download Go dependencies first (layer cache)
COPY sso/go.mod sso/go.sum* ./
ENV GOFLAGS="-mod=mod"
RUN go mod download

# Generate proto code
COPY proto /proto
RUN mkdir -p gen && \
    protoc \
      --go_out=gen --go_opt=paths=source_relative \
      --go-grpc_out=gen --go-grpc_opt=paths=source_relative \
      -I /proto \
      /proto/sso/sso.proto

# Build
COPY sso/ .
RUN CGO_ENABLED=0 GOOS=linux go build -o /sso ./cmd/sso

FROM alpine:3.19
RUN apk add --no-cache ca-certificates
WORKDIR /app
COPY --from=builder /sso .
EXPOSE 8080 50051
CMD ["./sso"]
