// Package logger wraps zerolog behind a small interface so the rest of the app does not depend on it.
package logger

import (
	"fmt"
	"os"
	"strings"

	"github.com/rs/zerolog"
)

type Interface interface {
	Debug(message string, args ...any)
	Info(message string, args ...any)
	Warn(message string, args ...any)
	Error(message any, args ...any)
	Fatal(message any, args ...any)
}

type Logger struct {
	logger *zerolog.Logger
}

var _ Interface = (*Logger)(nil)

func New(level string) *Logger {
	var l zerolog.Level

	switch strings.ToLower(level) {
	case "error":
		l = zerolog.ErrorLevel
	case "warn":
		l = zerolog.WarnLevel
	case "info":
		l = zerolog.InfoLevel
	case "debug":
		l = zerolog.DebugLevel
	default:
		l = zerolog.InfoLevel
	}

	zerolog.SetGlobalLevel(l)

	logger := zerolog.New(os.Stdout).With().Timestamp().Logger()

	return &Logger{logger: &logger}
}

func (l *Logger) Debug(message string, args ...any) { l.log(l.logger.Debug(), message, args...) }
func (l *Logger) Info(message string, args ...any)  { l.log(l.logger.Info(), message, args...) }
func (l *Logger) Warn(message string, args ...any)  { l.log(l.logger.Warn(), message, args...) }

func (l *Logger) Error(message any, args ...any) {
	if l.logger.GetLevel() == zerolog.DebugLevel {
		l.Debug(fmt.Sprint(message), args...)
	}
	l.msg(l.logger.Error(), message, args...)
}

func (l *Logger) Fatal(message any, args ...any) {
	l.msg(l.logger.Fatal(), message, args...)
	os.Exit(1)
}

func (l *Logger) log(ev *zerolog.Event, message string, args ...any) {
	if len(args) == 0 {
		ev.Msg(message)
		return
	}
	ev.Msgf(message, args...)
}

func (l *Logger) msg(ev *zerolog.Event, message any, args ...any) {
	switch m := message.(type) {
	case error:
		l.log(ev, m.Error(), args...)
	case string:
		l.log(ev, m, args...)
	default:
		l.log(ev, fmt.Sprintf("message %v has unknown type %T", message, message), args...)
	}
}
