package main

import (
	"fmt"
	"os"

	"app/config"
	"app/internal/app"
)

func main() {
	cfg, err := config.New()
	if err != nil {
		fmt.Fprintf(os.Stderr, "config error: %v\n", err)
		os.Exit(1)
	}

	app.Run(cfg)
}
