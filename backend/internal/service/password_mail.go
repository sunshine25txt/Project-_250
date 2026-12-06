package service

import (
	"context"
	"crypto/tls"
	"errors"
	"fmt"
	"net"
	"net/mail"
	"net/smtp"
	"time"
)

func (s *AuthService) sendResetEmail(ctx context.Context, to, code string) error {
	from, ok := normalizeEmail(s.cfg.SMTPFrom)
	if !ok {
		return ErrEmailUnavailable
	}
	dialer := &net.Dialer{Timeout: 5 * time.Second}
	addr := net.JoinHostPort(s.cfg.SMTPHost, s.cfg.SMTPPort)
	tlsConfig := &tls.Config{ServerName: s.cfg.SMTPHost, MinVersion: tls.VersionTLS12}

	var conn net.Conn
	var err error
	if s.cfg.SMTPPort == "465" {
		conn, err = (&tls.Dialer{NetDialer: dialer, Config: tlsConfig}).DialContext(ctx, "tcp", addr)
	} else {
		conn, err = dialer.DialContext(ctx, "tcp", addr)
	}
	if err != nil {
		return err
	}
	defer conn.Close()
	deadline := time.Now().Add(10 * time.Second)
	if limit, ok := ctx.Deadline(); ok && limit.Before(deadline) {
		deadline = limit
	}
	if err := conn.SetDeadline(deadline); err != nil {
		return err
	}
	client, err := smtp.NewClient(conn, s.cfg.SMTPHost)
	if err != nil {
		return err
	}
	if s.cfg.SMTPPort != "465" {
		if err := client.StartTLS(tlsConfig); err != nil {
			return err
		}
	}
	if err := client.Auth(smtp.PlainAuth("", s.cfg.SMTPUser, s.cfg.SMTPPass, s.cfg.SMTPHost)); err != nil {
		return err
	}
	if err := client.Mail(from); err != nil {
		return err
	}
	if err := client.Rcpt(to); err != nil {
		return err
	}
	body, err := client.Data()
	if err != nil {
		return err
	}
	fromHeader := (&mail.Address{Address: from}).String()
	toHeader := (&mail.Address{Address: to}).String()
	_, writeErr := fmt.Fprintf(body, "From: %s\r\nTo: %s\r\nSubject: School account password reset\r\n"+
		"Content-Type: text/plain; charset=utf-8\r\n\r\nYour password reset code is %s. It expires in 10 minutes.\r\n",
		fromHeader, toHeader, code)
	return errors.Join(writeErr, body.Close())
}
