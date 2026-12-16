// Package app assembles the dependencies and runs the service.
package app

import (
	"context"
	"fmt"
	"os"
	"os/signal"
	"syscall"

	"app/config"
	"app/internal/controller/restapi"
	"app/internal/repo"
	"app/internal/repo/cache"
	"app/internal/repo/webapi"
	"app/internal/services/proxy"
	"app/internal/services/warmer"
	"app/pkg/httpserver"
	"app/pkg/logger"
	redispkg "app/pkg/redis"
)

func Run(cfg *config.Config) {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	l := logger.New(cfg.Log.Level)
	l.Info("app - %s %s - upstream %s (api key: %t, %.1f rps, burst %d)",
		cfg.App.Name, cfg.App.Version, cfg.Morpho.UpstreamURL, cfg.Morpho.APIKey != "", cfg.Morpho.RPS, cfg.Morpho.Burst)

	// Repositories
	var store repo.ResponseCache
	if cfg.Redis.URL != "" {
		rdb, err := redispkg.New(ctx, cfg.Redis.URL, cfg.Redis.PoolSize)
		if err != nil {
			l.Fatal(fmt.Errorf("app - Run - redis.New: %w", err))
		}
		defer rdb.Close()
		store = cache.NewRedis(rdb)
		l.Info("app - cache: redis")
	} else {
		store = cache.NewMemory()
		l.Info("app - cache: in-memory")
	}

	upstream, err := webapi.NewMorpho(webapi.Options{
		UpstreamURL: cfg.Morpho.UpstreamURL,
		APIKey:      cfg.Morpho.APIKey,
		Timeout:     cfg.Morpho.Timeout,
		RPS:         cfg.Morpho.RPS,
		Burst:       cfg.Morpho.Burst,
		Cooldown:    cfg.Morpho.Cooldown,
		CooldownMax: cfg.Morpho.CooldownMax,
	})
	if err != nil {
		l.Fatal(fmt.Errorf("app - Run - webapi.NewMorpho: %w", err))
	}

	uth, err := webapi.NewUth(webapi.UthOptions{
		UpstreamURL: cfg.Uth.UpstreamURL,
		APIKey:      cfg.Uth.APIKey,
		Timeout:     cfg.Uth.Timeout,
		RPS:         cfg.Uth.RPS,
		Burst:       cfg.Uth.Burst,
	})
	if err != nil {
		l.Fatal(fmt.Errorf("app - Run - webapi.NewUth: %w", err))
	}
	l.Info("app - uth oracle api: %s (api key: %t), cors origins: %v", cfg.Uth.UpstreamURL, uth.Configured(), cfg.Proxy.CORSOrigins)

	// Services
	proxySvc := proxy.New(store, upstream, cfg.Cache.TTL, cfg.Proxy.Bypass, l)
	warmerSvc := warmer.New(proxySvc, store, warmer.Options{
		Interval:    cfg.Refresh.Interval,
		TrackKeep:   cfg.Cache.TrackKeep,
		Concurrency: cfg.Refresh.Concurrency,
		Retries:     cfg.Refresh.Retries,
		Seed:        cfg.Refresh.Seed,
		OnStart:     cfg.Refresh.OnStart,
	}, l)

	warmerDone := make(chan struct{})
	go func() {
		defer close(warmerDone)
		warmerSvc.Run(ctx)
	}()

	// HTTP server
	srv := httpserver.New(l,
		httpserver.Port(cfg.HTTP.Port),
		httpserver.ReadTimeout(cfg.HTTP.ReadTimeout),
		httpserver.WriteTimeout(cfg.HTTP.WriteTimeout),
		httpserver.AppName(cfg.App.Name),
	)
	restapi.NewRouter(srv.App, cfg, proxySvc, uth, l)
	srv.Start()

	interrupt := make(chan os.Signal, 1)
	signal.Notify(interrupt, os.Interrupt, syscall.SIGTERM)

	select {
	case s := <-interrupt:
		l.Info("app - Run - signal: %s", s.String())
	case err = <-srv.Notify():
		l.Error(fmt.Errorf("app - Run - httpServer.Notify: %w", err))
	}

	cancel()
	<-warmerDone

	if err = srv.Shutdown(); err != nil {
		l.Error(fmt.Errorf("app - Run - httpServer.Shutdown: %w", err))
	}
}
