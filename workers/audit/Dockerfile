FROM golang:1.26-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY *.go ./
RUN CGO_ENABLED=0 go build -trimpath -o /audit .

FROM alpine:3.23
COPY --from=build /audit /usr/local/bin/audit
USER 65534:65534
ENTRYPOINT ["/usr/local/bin/audit"]
