# Build stage
FROM golang:1.26-alpine AS builder

WORKDIR /app

# Install git and ca-certificates if needed
RUN apk add --no-cache git ca-certificates tzdata

COPY go.mod go.sum ./
RUN go mod download

COPY . .

RUN CGO_ENABLED=0 GOOS=linux go build -ldflags="-w -s" -o /app/server ./cmd/server \
    && CGO_ENABLED=0 GOOS=linux go build -ldflags="-w -s" -o /app/demo ./cmd/demo

# Final stage
FROM alpine:3.20

WORKDIR /app

RUN apk --no-cache add ca-certificates tzdata \
    && addgroup -S school \
    && adduser -S -G school school

COPY --from=builder /app/server /app/server
COPY --from=builder /app/demo /app/demo
USER school

EXPOSE 8080

CMD ["/app/server"]
