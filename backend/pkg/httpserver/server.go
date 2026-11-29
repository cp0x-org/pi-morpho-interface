// Package httpserver wraps a Fiber app with start/notify/shutdown plumbing.
package httpserver

import (
	"context"
	"time"

	"github.com/gofiber/fiber/v3"

	"app/pkg/logger"
)

const (
	defaultReadTimeout     = 15 * time.Second
	defaultWriteTimeout    = 60 * time.Second
	defaultAddr            = ":8080"
	defaultShutdownTimeout = 10 * time.Second
)

type Server struct {
	App    *fiber.App
	notify chan error

	addr            string
	readTimeout     time.Duration
	writeTimeout    time.Duration
	shutdownTimeout time.Duration
	appName         string
	l               logger.Interface
}

type Option func(*Server)

func Port(port string) Option             { return func(s *Server) { s.addr = ":" + port } }
func ReadTimeout(d time.Duration) Option  { return func(s *Server) { s.readTimeout = d } }
func WriteTimeout(d time.Duration) Option { return func(s *Server) { s.writeTimeout = d } }
func AppName(name string) Option          { return func(s *Server) { s.appName = name } }

func New(l logger.Interface, opts ...Option) *Server {
	s := &Server{
		notify:          make(chan error, 1),
		addr:            defaultAddr,
		readTimeout:     defaultReadTimeout,
		writeTimeout:    defaultWriteTimeout,
		shutdownTimeout: defaultShutdownTimeout,
		l:               l,
	}

	for _, opt := range opts {
		opt(s)
	}

	s.App = fiber.New(fiber.Config{
		AppName:      s.appName,
		ReadTimeout:  s.readTimeout,
		WriteTimeout: s.writeTimeout,
		// Values from fiber.Ctx are reused between requests; Immutable makes the copies for us,
		// which matters because the proxy keeps request/response data in the cache and in goroutines.
		Immutable:     true,
		StrictRouting: false,
		CaseSensitive: true,
	})

	return s
}

func (s *Server) Start() {
	go func() {
		s.l.Info("httpserver - listening on %s", s.addr)
		s.notify <- s.App.Listen(s.addr, fiber.ListenConfig{DisableStartupMessage: true})
		close(s.notify)
	}()
}

func (s *Server) Notify() <-chan error { return s.notify }

func (s *Server) Shutdown() error {
	ctx, cancel := context.WithTimeout(context.Background(), s.shutdownTimeout)
	defer cancel()

	return s.App.ShutdownWithContext(ctx)
}
