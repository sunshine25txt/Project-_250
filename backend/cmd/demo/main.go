package main

import (
	"context"
	"embed"
	"flag"
	"fmt"
	"os"
	"time"

	"golang.org/x/crypto/bcrypt"
	"school-management-backend/internal/config"
	"school-management-backend/internal/database"
)

//go:embed *.sql
var seedFiles embed.FS

func main() {
	dryRun := flag.Bool("dry-run", false, "validate the demo data and roll back")
	flag.Parse()
	if err := run(*dryRun); err != nil {
		fmt.Fprintln(os.Stderr, "Demo data:", err)
		os.Exit(1)
	}
}

func run(dryRun bool) error {
	password := os.Getenv("SCHOOL_DEMO_PASSWORD")
	if len(password) < 12 || len(password) > 72 {
		return fmt.Errorf("set SCHOOL_DEMO_PASSWORD to a local demo password of 12–72 bytes")
	}
	cfg := config.Load()
	if cfg.DatabaseURL == "" {
		return fmt.Errorf("configure the school database connection")
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(password), 12)
	if err != nil {
		return fmt.Errorf("hash demo password: %w", err)
	}
	pool, err := database.Connect(cfg.DatabaseURL)
	if err != nil {
		return err
	}
	defer pool.Close()
	ctx, cancel := context.WithTimeout(context.Background(), time.Minute)
	defer cancel()
	tx, err := pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if _, err := tx.Exec(ctx, "SELECT pg_advisory_xact_lock(803510027)"); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, "CREATE TEMP TABLE demo_seed_request (password_hash text NOT NULL) ON COMMIT DROP"); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, "INSERT INTO demo_seed_request VALUES ($1)", string(hash)); err != nil {
		return err
	}
	files, err := seedFiles.ReadDir(".")
	if err != nil {
		return err
	}
	for _, file := range files {
		source, err := seedFiles.ReadFile(file.Name())
		if err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, string(source)); err != nil {
			return fmt.Errorf("apply %s: %w", file.Name(), err)
		}
	}
	var start, end string
	var classes, teachers, students, attendance int
	err = tx.QueryRow(ctx, `
		SELECT c.start_on::text, c.end_on::text,
		       (SELECT count(*) FROM demo_seed_classes),
		       (SELECT count(DISTINCT teacher_id) FROM demo_seed_classes),
		       (SELECT count(*) FROM demo_seed_students),
		       (SELECT count(*) FROM attendance a JOIN demo_seed_classes k ON k.id=a.class_id
		        JOIN demo_seed_students s ON s.id=a.student_id WHERE a.date BETWEEN c.start_on AND c.end_on)
		FROM demo_seed_context c`).Scan(&start, &end, &classes, &teachers, &students, &attendance)
	if err != nil {
		return err
	}
	if dryRun {
		if err := tx.Rollback(ctx); err != nil {
			return err
		}
		fmt.Print("Demo data validated and rolled back. ")
	} else {
		if err := tx.Commit(ctx); err != nil {
			return err
		}
		fmt.Print("Demo data saved. ")
	}
	fmt.Printf("%d classes, %d teachers, %d students and %d attendance records between %s and %s.\n",
		classes, teachers, students, attendance, start, end)
	return nil
}
